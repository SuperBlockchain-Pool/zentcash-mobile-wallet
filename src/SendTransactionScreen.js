// Copyright (C) 2021, Zent Cash Foundation
//
// Please see the included LICENSE file for more information.

import React from 'react';

import * as Animatable from 'react-native-animatable';

import TextTicker from 'react-native-text-ticker';

import { prettyPrintAmount } from 'turtlecoin-wallet-backend';

import { View, Text, Clipboard } from 'react-native';

import { Button } from 'react-native-elements';

import Config from './Config';

import { Globals } from './Globals';
import { BottomButton } from './SharedComponents';
import { navigateWithDisabledBack, delay, toastPopUp } from './Utilities';

/* ------------------------------------------------------------------ */
/*  SendTransactionScreen                                               */
/*                                                                      */
/*  Parámetros de navegación esperados:                                 */
/*    hash, amount, address, nickname, memo  – datos de la TX          */
/*    rootRoute  – nombre de la ruta raíz del stack actual              */
/*                 ('ChoosePayee' en Transfer, 'QuickPay' en QP)        */
/* ------------------------------------------------------------------ */

export class SendTransactionScreen extends React.Component {
    static navigationOptions = {
        header: null,
    };

    constructor(props) {
        super(props);

        const p = this.props.navigation.state.params;

        this.state = {
            errMsg: '',
            hash:      p.hash,
            amount:    p.amount,
            address:   p.address,
            nickname:  p.nickname,
            memo:      p.memo,
            rootRoute: p.rootRoute,
            homeEnabled: false,
            sent: false,
        };

        this.sendTransaction();
    }

    async sendTransaction() {
        await delay(500);

        const result = await Globals.wallet.sendPreparedTransaction(this.state.hash);

        if (!result.success) {
            Globals.wallet.deletePreparedTransaction(this.state.hash);
            this.setState({ errMsg: result.error.toString(), homeEnabled: true });
        } else {
            this.setState({ homeEnabled: true, sent: true });

            Globals.addTransactionDetails({
                hash:    this.state.hash,
                memo:    this.state.memo,
                address: this.state.address,
                payee:   this.state.nickname,
            });
        }
    }

    render() {
        const theme = this.props.screenProps.theme;

        const sending = (
            <Animatable.Text
                style={{ color: theme.primaryColour, fontSize: 25 }}
                animation='pulse'
                iterationCount='infinite'
            >
                Sending transaction, please wait...
            </Animatable.Text>
        );

        const fail = (
            <View>
                <Animatable.Text
                    style={{ color: 'red', fontSize: 25, marginBottom: 25, fontWeight: 'bold' }}
                    animation='shake'
                    delay={1000}
                >
                    Transaction failed!
                </Animatable.Text>
                <Text style={{ fontSize: 13 }}>{this.state.errMsg}</Text>
            </View>
        );

        const success = (
            <View>
                <Animatable.Text
                    style={{
                        color: theme.primaryColour,
                        fontSize: 25,
                        marginBottom: 25,
                        fontWeight: 'bold',
                    }}
                    animation='tada'
                    delay={1000}
                >
                    Transaction complete
                </Animatable.Text>

                <Text style={{ fontSize: 13, color: theme.slightlyMoreVisibleColour }}>
                    <Text style={{ color: theme.primaryColour, fontWeight: 'bold' }}>
                        {prettyPrintAmount(this.state.amount, Config)}{' '}
                    </Text>
                    was sent to{' '}
                    <Text style={{ color: theme.primaryColour, fontWeight: 'bold' }}>
                        {this.state.nickname}{'\'s '}
                    </Text>
                    account.
                </Text>

                <Text style={{
                    fontSize: 15,
                    color: theme.primaryColour,
                    fontWeight: 'bold',
                    marginTop: 15,
                }}>
                    Transaction hash
                </Text>

                <TextTicker
                    marqueeDelay={1000}
                    duration={220 * 64}
                    style={{ color: theme.slightlyMoreVisibleColour }}
                >
                    {this.state.hash}
                </TextTicker>

                <Button
                    containerStyle={{
                        alignItems: 'flex-start',
                        justifyContent: 'flex-start',
                        marginLeft: -8,
                    }}
                    title='Copy'
                    onPress={() => {
                        Clipboard.setString(this.state.hash);
                        toastPopUp('Transaction hash copied');
                    }}
                    titleStyle={{ color: theme.primaryColour, fontSize: 13 }}
                    type="clear"
                />
            </View>
        );

        return (
            <View style={{ flex: 1, backgroundColor: theme.backgroundColour }}>
                <View style={{
                    flex: 1,
                    alignItems: 'flex-start',
                    justifyContent: 'flex-start',
                    marginTop: 60,
                    marginHorizontal: 30,
                }}>
                    {this.state.sent
                        ? success
                        : this.state.errMsg === ''
                            ? sending
                            : fail
                    }
                </View>

                <BottomButton
                    title="Home"
                    onPress={() => {
                        this.props.navigation.dispatch(
                            navigateWithDisabledBack(this.state.rootRoute)
                        );
                        this.props.navigation.navigate('Main');
                    }}
                    disabled={!this.state.homeEnabled}
                    {...this.props}
                />
            </View>
        );
    }
}
